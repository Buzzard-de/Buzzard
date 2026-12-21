const channels = module.require("./channels");
const errors = module.require("./errors");
const networkGuard = module.require("./networkGuard");
const store = module.require("./store");
const gateway = module.require("./gateway");
const adapters = module.require("./adapters");
const service = module.require("./service");

module.exports = {
  ...channels,
  ...errors,
  ...networkGuard,
  ...gateway,
  ...adapters,
  ...service,
  store,
};
