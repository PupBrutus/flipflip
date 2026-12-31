"use strict";

// The require path is static so webpack's asset relocator can find the binary
// and copy it next to the bundle.
// The try block makes webpack treat a missing binary (a failed optional build)
// as optional instead of failing the bundle; LinkManager then reports Link as
// unavailable.
try {
  module.exports = require("./build/Release/flipflip_link.node");
} catch (e) {
  throw e;
}
