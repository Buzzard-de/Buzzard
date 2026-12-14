#define _GNU_SOURCE

#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/syscall.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <unistd.h>

#ifndef __NR_pidfd_open
#define __NR_pidfd_open 434
#endif
#ifndef __NR_pidfd_send_signal
#define __NR_pidfd_send_signal 424
#endif

static int protected_pid(pid_t pid) {
  return pid == 2113478 || pid == 2113730 || pid == 2236690 || pid == 2186306;
}

static int forbidden_pid(pid_t pid) {
  return pid <= 1 || protected_pid(pid);
}

static void trim(char *value) {
  size_t len = strlen(value);
  while (len > 0 && (value[len - 1] == '\n' || value[len - 1] == '\r')) value[--len] = '\0';
}

static int read_start_ticks(pid_t pid, char *out, size_t outlen) {
  char path[64];
  char buf[1024];
  char *end;
  char *cursor;
  int field = 0;
  snprintf(path, sizeof path, "/proc/%d/stat", (int)pid);
  FILE *file = fopen(path, "r");
  if (!file) return -1;
  if (!fgets(buf, sizeof buf, file)) {
    fclose(file);
    return -1;
  }
  fclose(file);
  end = strrchr(buf, ')');
  if (!end) return -1;
  cursor = end + 1;
  while (*cursor == ' ') cursor++;
  while (*cursor && field <= 19) {
    char *start = cursor;
    while (*cursor && *cursor != ' ' && *cursor != '\n') cursor++;
    if (field == 19) {
      size_t len = (size_t)(cursor - start);
      if (len == 0 || len + 1 > outlen) return -1;
      memcpy(out, start, len);
      out[len] = '\0';
      return 0;
    }
    field++;
    while (*cursor == ' ') cursor++;
  }
  return -1;
}

static int pidfd_open_pid(pid_t pid) {
  return (int)syscall(__NR_pidfd_open, pid, 0);
}

static int pidfd_signal(int pidfd, int signal) {
  return (int)syscall(__NR_pidfd_send_signal, pidfd, signal, NULL, 0);
}

static int send_mode(pid_t pid, const char *expected, const char *name) {
  char ticks[64];
  char again[64];
  int signal = 0;
  int pidfd;
  if (forbidden_pid(pid) || !expected || !expected[0]) {
    printf("{\"ok\":false,\"code\":\"LIVE_PID_FORBIDDEN\"}\n");
    return 2;
  }
  if (strcmp(name, "SIGTERM") == 0) signal = SIGTERM;
  else if (strcmp(name, "SIGKILL") == 0) signal = SIGKILL;
  else {
    printf("{\"ok\":false,\"code\":\"SIGNAL_REFUSED\"}\n");
    return 2;
  }
  if (read_start_ticks(pid, ticks, sizeof ticks) != 0) {
    printf("{\"ok\":false,\"code\":\"IDENTITY_UNCERTAIN\"}\n");
    return 2;
  }
  if (strcmp(ticks, expected) != 0) {
    printf("{\"ok\":false,\"code\":\"PID_REUSED\"}\n");
    return 2;
  }
  pidfd = pidfd_open_pid(pid);
  if (pidfd < 0) {
    printf("{\"ok\":false,\"code\":\"PIDFD_UNAVAILABLE\",\"errno\":%d}\n", errno);
    return 2;
  }
  if (read_start_ticks(pid, again, sizeof again) != 0 || strcmp(again, expected) != 0) {
    close(pidfd);
    printf("{\"ok\":false,\"code\":\"PID_REUSED\"}\n");
    return 2;
  }
  if (pidfd_signal(pidfd, signal) != 0) {
    int err = errno;
    close(pidfd);
    if (err == ESRCH) printf("{\"ok\":true,\"code\":\"ALREADY_ENDED\",\"signal\":null}\n");
    else printf("{\"ok\":false,\"code\":\"PIDFD_UNAVAILABLE\",\"errno\":%d}\n", err);
    return err == ESRCH ? 0 : 2;
  }
  close(pidfd);
  printf("{\"ok\":true,\"code\":\"SIGNAL_SENT\",\"signal\":\"%s\"}\n", name);
  return 0;
}

static int read_grant(const char *path, pid_t *pid, char *ticks, size_t ticks_len, char *signal_name, size_t signal_len) {
  FILE *file = fopen(path, "r");
  char kind[64];
  char pid_text[64];
  char single[16];
  char *end = NULL;
  long value;
  if (!file) return -1;
  if (!fgets(kind, sizeof kind, file) || !fgets(pid_text, sizeof pid_text, file) || !fgets(ticks, ticks_len, file) || !fgets(signal_name, signal_len, file) || !fgets(single, sizeof single, file)) {
    fclose(file);
    return -1;
  }
  fclose(file);
  trim(kind);
  trim(pid_text);
  trim(ticks);
  trim(signal_name);
  trim(single);
  if (strcmp(kind, "PIDFD_STOP_GRANT") != 0 || strcmp(single, "1") != 0 || ticks[0] == '\0') return -1;
  value = strtol(pid_text, &end, 10);
  if (!end || *end || value <= 0 || value > 4194304) return -1;
  if (value <= 1) return -2;
  *pid = (pid_t)value;
  (void)signal_len;
  return 0;
}

static int send_granted(const char *grant_path, int dry) {
  pid_t pid = 0;
  char expected[64];
  char signal_name[32];
  char ticks[64];
  char again[64];
  char consumed[4096];
  int read = read_grant(grant_path, &pid, expected, sizeof expected, signal_name, sizeof signal_name);
  int signal = 0;
  int pidfd;
  if (read == -2 || pid <= 1) {
    printf("{\"ok\":false,\"code\":\"LIVE_PID_FORBIDDEN\"}\n");
    return 2;
  }
  if (read != 0) {
    printf("{\"ok\":false,\"code\":\"LIVE_PID_FORBIDDEN\"}\n");
    return 2;
  }
  if (strcmp(signal_name, "SIGTERM") == 0) signal = SIGTERM;
  else if (strcmp(signal_name, "SIGKILL") == 0) signal = SIGKILL;
  else {
    printf("{\"ok\":false,\"code\":\"SIGNAL_REFUSED\"}\n");
    return 2;
  }
  if (read_start_ticks(pid, ticks, sizeof ticks) != 0) {
    printf("{\"ok\":false,\"code\":\"IDENTITY_UNCERTAIN\"}\n");
    return 2;
  }
  if (strcmp(ticks, expected) != 0) {
    printf("{\"ok\":false,\"code\":\"PID_REUSED\"}\n");
    return 2;
  }
  if (dry) {
    printf("{\"ok\":true,\"code\":\"GRANT_MATCHED\",\"signal\":null}\n");
    return 0;
  }
  pidfd = pidfd_open_pid(pid);
  if (pidfd < 0) {
    printf("{\"ok\":false,\"code\":\"PIDFD_UNAVAILABLE\",\"errno\":%d}\n", errno);
    return 2;
  }
  if (read_start_ticks(pid, again, sizeof again) != 0 || strcmp(again, expected) != 0) {
    close(pidfd);
    printf("{\"ok\":false,\"code\":\"PID_REUSED\"}\n");
    return 2;
  }
  if (strlen(grant_path) + strlen(".consumed") + 1 > sizeof consumed) {
    close(pidfd);
    printf("{\"ok\":false,\"code\":\"PIDFD_UNAVAILABLE\"}\n");
    return 2;
  }
  snprintf(consumed, sizeof consumed, "%s.consumed", grant_path);
  if (rename(grant_path, consumed) != 0) {
    close(pidfd);
    printf("{\"ok\":false,\"code\":\"PERMIT_CONSUMED\"}\n");
    return 2;
  }
  {
    FILE *used = fopen(consumed, "w");
    if (!used) {
      close(pidfd);
      printf("{\"ok\":false,\"code\":\"PERMIT_CONSUMED\"}\n");
      return 2;
    }
    fputs("PIDFD_STOP_GRANT_USED\n", used);
    fclose(used);
  }
  if (pidfd_signal(pidfd, signal) != 0) {
    int err = errno;
    close(pidfd);
    if (err == ESRCH) printf("{\"ok\":true,\"code\":\"ALREADY_ENDED\",\"signal\":null}\n");
    else printf("{\"ok\":false,\"code\":\"PIDFD_UNAVAILABLE\",\"errno\":%d}\n", err);
    return err == ESRCH ? 0 : 2;
  }
  close(pidfd);
  printf("{\"ok\":true,\"code\":\"SIGNAL_SENT\",\"signal\":\"%s\"}\n", signal_name);
  return 0;
}

static int selftest(void) {
  pid_t first = fork();
  char ticks[64];
  char again[64];
  int pidfd;
  int status = 0;
  pid_t next;
  int stale;
  int stale_errno;
  if (first < 0) {
    printf("{\"ok\":false,\"code\":\"PIDFD_UNAVAILABLE\"}\n");
    return 2;
  }
  if (first == 0) {
    for (;;) pause();
  }
  if (read_start_ticks(first, ticks, sizeof ticks) != 0) {
    kill(first, SIGKILL);
    waitpid(first, &status, 0);
    printf("{\"ok\":false,\"code\":\"IDENTITY_UNCERTAIN\"}\n");
    return 2;
  }
  pidfd = pidfd_open_pid(first);
  if (pidfd < 0) {
    kill(first, SIGKILL);
    waitpid(first, &status, 0);
    printf("{\"ok\":false,\"code\":\"PIDFD_UNAVAILABLE\",\"errno\":%d}\n", errno);
    return 2;
  }
  if (read_start_ticks(first, again, sizeof again) != 0 || strcmp(again, ticks) != 0) {
    close(pidfd);
    kill(first, SIGKILL);
    waitpid(first, &status, 0);
    printf("{\"ok\":false,\"code\":\"PID_REUSED\"}\n");
    return 2;
  }
  if (pidfd_signal(pidfd, SIGTERM) != 0) {
    close(pidfd);
    kill(first, SIGKILL);
    waitpid(first, &status, 0);
    printf("{\"ok\":false,\"code\":\"PIDFD_UNAVAILABLE\",\"errno\":%d}\n", errno);
    return 2;
  }
  waitpid(first, &status, 0);
  next = fork();
  if (next < 0) {
    close(pidfd);
    printf("{\"ok\":false,\"code\":\"PIDFD_UNAVAILABLE\"}\n");
    return 2;
  }
  if (next == 0) {
    for (;;) pause();
  }
  errno = 0;
  stale = pidfd_signal(pidfd, SIGKILL);
  stale_errno = errno;
  close(pidfd);
  if (kill(next, 0) != 0) {
    printf("{\"ok\":false,\"code\":\"STALE_FD_HIT_NEW_PROCESS\"}\n");
    return 2;
  }
  kill(next, SIGKILL);
  waitpid(next, &status, 0);
  if (stale == 0 || stale_errno != ESRCH) {
    printf("{\"ok\":false,\"code\":\"STALE_SIGNAL_UNEXPECTED\",\"errno\":%d}\n", stale_errno);
    return 2;
  }
  printf("{\"ok\":true,\"code\":\"PIDFD_SELFTEST\",\"first\":%d,\"startTicks\":\"%s\",\"next\":%d,\"stale\":\"ESRCH\"}\n", (int)first, ticks, (int)next);
  return 0;
}

int main(int argc, char **argv) {
  if (argc == 2 && strcmp(argv[1], "selftest") == 0) return selftest();
  if (argc == 3 && (strcmp(argv[1], "send-granted") == 0 || strcmp(argv[1], "check-granted") == 0)) {
    return send_granted(argv[2], strcmp(argv[1], "check-granted") == 0);
  }
  if (argc == 5 && strcmp(argv[1], "send") == 0) {
    char *end = NULL;
    long pid = strtol(argv[2], &end, 10);
    if (!end || *end || pid <= 0 || pid > 4194304) {
      printf("{\"ok\":false,\"code\":\"IDENTITY_UNCERTAIN\"}\n");
      return 2;
    }
    return send_mode((pid_t)pid, argv[3], argv[4]);
  }
  printf("{\"ok\":false,\"code\":\"PIDFD_UNAVAILABLE\"}\n");
  return 2;
}
