#include <sqlite3.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

static int refuse_commit(void *unused) {
  (void)unused;
  return 1;
}

static void print_rc(const char *label, int rc) {
  fprintf(stderr, "%s %d %s\n", label, rc, sqlite3_errstr(rc));
}

static int exec_sql(sqlite3 *db, const char *sql) {
  char *error = NULL;
  int rc = sqlite3_exec(db, sql, NULL, NULL, &error);
  if (error) {
    fprintf(stderr, "sql error: %s\n", error);
    sqlite3_free(error);
  }
  return rc;
}

static void commit_hook_case(const char *path) {
  sqlite3 *db = NULL;
  sqlite3_open(path, &db);
  exec_sql(db, "CREATE TABLE IF NOT EXISTS t(id INTEGER PRIMARY KEY); DELETE FROM t;");
  sqlite3_commit_hook(db, refuse_commit, NULL);
  int rc = exec_sql(db, "BEGIN IMMEDIATE; INSERT INTO t(id) VALUES (1); COMMIT;");
  print_rc("commit_hook", rc);
  sqlite3_stmt *stmt = NULL;
  sqlite3_prepare_v2(db, "SELECT COUNT(*) FROM t", -1, &stmt, NULL);
  sqlite3_step(stmt);
  fprintf(stderr, "commit_hook_rows %d\n", sqlite3_column_int(stmt, 0));
  sqlite3_finalize(stmt);
  sqlite3_close(db);
}

static void same_process_lock(const char *path, int shared) {
  sqlite3 *holder = NULL;
  sqlite3 *writer = NULL;
  int flags = SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE;
  if (shared) flags |= SQLITE_OPEN_SHAREDCACHE;
  sqlite3_enable_shared_cache(shared);
  sqlite3_open_v2(path, &holder, flags, NULL);
  sqlite3_open_v2(path, &writer, flags, NULL);
  sqlite3_busy_timeout(writer, 0);
  exec_sql(holder, "CREATE TABLE IF NOT EXISTS t(id INTEGER PRIMARY KEY);");
  exec_sql(holder, "BEGIN IMMEDIATE;");
  int rc = exec_sql(writer, "BEGIN IMMEDIATE;");
  print_rc(shared ? "same_process_shared_cache" : "same_process_private_cache", rc);
  exec_sql(holder, "ROLLBACK;");
  sqlite3_close(writer);
  sqlite3_close(holder);
  sqlite3_enable_shared_cache(0);
}

static void other_process_lock(const char *path) {
  sqlite3 *holder = NULL;
  sqlite3_open(path, &holder);
  exec_sql(holder, "CREATE TABLE IF NOT EXISTS t(id INTEGER PRIMARY KEY);");
  exec_sql(holder, "BEGIN IMMEDIATE;");
  pid_t pid = fork();
  if (pid == 0) {
    sqlite3 *writer = NULL;
    sqlite3_open(path, &writer);
    sqlite3_busy_timeout(writer, 0);
    int rc = exec_sql(writer, "BEGIN IMMEDIATE;");
    print_rc("separate_process", rc);
    sqlite3_close(writer);
    _exit(0);
  }
  waitpid(pid, NULL, 0);
  exec_sql(holder, "ROLLBACK;");
  sqlite3_close(holder);
}

int main(void) {
  char dir[] = "/tmp/batch23-sqlite-XXXXXX";
  if (!mkdtemp(dir)) return 1;
  char path[256];
  snprintf(path, sizeof(path), "%s/probe.db", dir);
  commit_hook_case(path);
  same_process_lock(path, 0);
  same_process_lock(path, 1);
  other_process_lock(path);
  return 0;
}
