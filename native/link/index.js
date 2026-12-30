"use strict";

// The require path is static so webpack's asset relocator can find the binary
// and copy it next to the bundle.
module.exports = require("./build/Release/flipflip_link.node");
