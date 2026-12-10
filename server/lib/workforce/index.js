"use strict";

const { CONTRACT } = require("./contract");
const { createSecurity } = require("./security");
const { createMemory } = require("./memory");
const { createQueue } = require("./queue");
const { createAgentFactory } = require("./agentFactory");
const { createDepartments } = require("./departments");
const { createLanguageRegistry } = require("./translation/languages");
const { createApprovalCenter } = require("./approvalCenter");
const { createCommandCenter } = require("./commandCenter");
const { createLocalModelAdapter } = require("./translation/localAdapter");
const { evaluate, createReviewQueues } = require("./translation/quality");
const { createTranslationLane } = require("./translation/continuous");
const { keepWorking } = require("./keepWorking");
const { createRegistry } = require("./registry");
const { hostSnapshot, localeCoverage, COMPARISON } = require("./translation/modelCatalog");
const { productionWrite } = require("./catalogWriter");

const HUMAN = { id: "human_operator", kind: "human" };

const SEED_AGENTS = [
  { id: "translator_1", specialty: "translation", department: "translation", permissions: ["task.execute", "translation.propose", "memory.write", "memory.read"], scopes: ["translation.glossary", "department.chain"] },
  { id: "grammar_1", specialty: "grammar", department: "translation", permissions: ["task.execute", "translation.review"], scopes: ["translation.glossary"] },
  { id: "meaning_1", specialty: "meaning", department: "translation", permissions: ["task.execute", "translation.review"], scopes: ["translation.glossary"] },
  { id: "local_1", specialty: "local", department: "translation", permissions: ["task.execute", "translation.review"], scopes: ["translation.glossary"] },
  { id: "category_1", specialty: "category-review", department: "translation", permissions: ["task.execute", "translation.review"], scopes: ["translation.glossary"] },
  { id: "quality_1", specialty: "quality", department: "translation", permissions: ["task.execute", "security.audit", "translation.review"], scopes: ["translation.glossary"] },
  { id: "translator_2", specialty: "translation", department: "translation", permissions: ["task.execute", "translation.propose"], scopes: ["translation.glossary"], temporary: false },
];

function createWorkforce(options = {}) {
  const maxConcurrent = options.maxConcurrent || 6;
  const maxDefined = options.maxDefined || 500;
  const security = createSecurity({ esat: options.esat, humanIds: options.humanIds || [HUMAN.id], maxDenials: options.maxDenials });
  const memory = createMemory({ security });
  const queue = createQueue({ maxConcurrent, storePath: options.queueStore || null });
  const factory = createAgentFactory({ security, maxDefined, maxConcurrent });
  const languages = createLanguageRegistry();
  const localModel = options.localModel || createLocalModelAdapter({ modelDir: options.modelDir });
  const approval = createApprovalCenter();
  const departments = createDepartments({ languages, adapter: localModel, security });
  const reviewQueues = createReviewQueues();
  const registry = createRegistry();
  const command = createCommandCenter({
    security,
    queue,
    factory,
    departments,
    approval,
    languages,
    reviewQueues,
    registry,
    memory,
  });
  for (const spec of SEED_AGENTS) factory.create(HUMAN, spec);
  for (const department of departments.list()) {
    if (department.id === "translation") continue;
    factory.create(HUMAN, {
      id: `${department.id}_profile`,
      specialty: department.specialty,
      department: department.id,
      permissions: ["task.execute", "memory.read"],
      scopes: [`${department.id}.read`, "department.chain"],
    });
  }
  const translationLane = createTranslationLane({ queue, factory, reviewQueues });

  function phaseReport() {
    return [
      { phase: 1, name: "Sözleşme", state: "WORKING", live: true },
      { phase: 2, name: "Komuta merkezi", state: "WORKING", live: true },
      { phase: 3, name: "Ajan fabrikası", state: "WORKING", live: true },
      { phase: 4, name: "İletişim ve kuyruk", state: "WORKING", live: true },
      { phase: 5, name: "Kurumsal hafıza", state: "WORKING", live: true },
      { phase: 6, name: "Yetki ve güvenlik", state: "WORKING", live: true },
      { phase: 7, name: "Çeviri motoru", state: localModel.kind === "local" && localModel.weightsLoaded ? "MODEL_LOADED" : "ADAPTER_READY_MODEL_ABSENT", live: false, note: "Ağırlık yoksa çeviri yapılmış sayılmaz." },
      { phase: 8, name: "Kalite zinciri", state: "WORKING", live: true },
      { phase: 9, name: "İnsan onay merkezi", state: "WORKING", live: true, note: "Katalog dosyasına yazmaz." },
      { phase: 10, name: "Diğer departmanlar", state: "WORKING", live: true, note: "Ticari işlem başlatılmaz." },
      { phase: 11, name: "Bağımsız denetim", state: "WORKING", live: true },
      { phase: 12, name: "Entegrasyon testleri", state: "TESTS_PRESENT", live: false, note: "Üç vitest dosyası. Model ağırlığı ve üretim kataloğu kapalı." },
    ];
  }

  return {
    contract: CONTRACT,
    human: HUMAN,
    security,
    memory,
    queue,
    factory,
    languages,
    approval,
    departments,
    command,
    reviewQueues,
    registry,
    phaseReport,
    continuous(options) {
      return keepWorking({ security, queue, factory, memory, translation: { lane: translationLane }, human: HUMAN }, options);
    },
    translation: {
      adapter: localModel,
      evaluate,
      lane: translationLane,
      host: hostSnapshot(),
      coverage: localeCoverage(),
      comparison: COMPARISON,
      productionCatalog: productionWrite,
    },
  };
}

module.exports = { createWorkforce, HUMAN };
