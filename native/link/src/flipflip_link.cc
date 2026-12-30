// Ableton Link binding for FlipFlip.
//
// A deliberately small Node-API (C) addon: one Link instance per process,
// polled from JavaScript. Node-API is ABI-stable, so the same build loads in
// plain Node and in any Electron version for the same OS and CPU.
//
// Ableton Link is GPL-2.0-or-later, so this addon is too (see ../LICENSE.md).

#include <ableton/Link.hpp>
#include <node_api.h>

#include <chrono>
#include <mutex>

namespace
{

std::mutex gMutex;
// A plain heap pointer, never a static object: destroying Link joins its
// network threads, and doing that from a static destructor while Windows
// unloads the DLL deadlocks on the loader lock. It is freed from a Node-API
// environment cleanup hook instead (see Init).
ableton::Link* gLink = nullptr;

constexpr double kDefaultTempo = 120.0;

#define NAPI_CALL(env, call)                                                     \
  do                                                                             \
  {                                                                              \
    if ((call) != napi_ok)                                                       \
    {                                                                            \
      napi_throw_error((env), nullptr, "flipflip-link: Node-API call failed");   \
      return nullptr;                                                            \
    }                                                                            \
  } while (0)

ableton::Link& link()
{
  if (!gLink)
  {
    gLink = new ableton::Link(kDefaultTempo);
  }
  return *gLink;
}

bool readArgs(napi_env env, napi_callback_info info, size_t expected, napi_value* argv)
{
  size_t argc = expected;
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr) != napi_ok)
  {
    return false;
  }
  if (argc < expected)
  {
    napi_throw_type_error(env, nullptr, "flipflip-link: missing argument");
    return false;
  }
  return true;
}

bool readDouble(napi_env env, napi_value value, double* out)
{
  if (napi_get_value_double(env, value, out) != napi_ok)
  {
    napi_throw_type_error(env, nullptr, "flipflip-link: expected a number");
    return false;
  }
  return true;
}

napi_value setNumber(napi_env env, napi_value obj, const char* key, double v)
{
  napi_value n;
  NAPI_CALL(env, napi_create_double(env, v, &n));
  NAPI_CALL(env, napi_set_named_property(env, obj, key, n));
  return obj;
}

napi_value setBool(napi_env env, napi_value obj, const char* key, bool v)
{
  napi_value b;
  NAPI_CALL(env, napi_get_boolean(env, v, &b));
  NAPI_CALL(env, napi_set_named_property(env, obj, key, b));
  return obj;
}

// enable(enabled: boolean): void
napi_value Enable(napi_env env, napi_callback_info info)
{
  napi_value argv[1];
  if (!readArgs(env, info, 1, argv))
  {
    return nullptr;
  }
  bool enabled = false;
  NAPI_CALL(env, napi_get_value_bool(env, argv[0], &enabled));
  std::lock_guard<std::mutex> lock(gMutex);
  link().enable(enabled);
  return nullptr;
}

// setTempo(bpm: number): void — proposes a tempo to the whole session.
napi_value SetTempo(napi_env env, napi_callback_info info)
{
  napi_value argv[1];
  double bpm = 0;
  if (!readArgs(env, info, 1, argv) || !readDouble(env, argv[0], &bpm))
  {
    return nullptr;
  }
  if (!(bpm >= 20.0 && bpm <= 999.0))
  {
    napi_throw_range_error(env, nullptr, "flipflip-link: tempo must be 20-999 BPM");
    return nullptr;
  }
  std::lock_guard<std::mutex> lock(gMutex);
  auto& l = link();
  auto state = l.captureAppSessionState();
  state.setTempo(bpm, l.clock().micros());
  l.commitAppSessionState(state);
  return nullptr;
}

// state(quantum: number): { enabled, peers, tempo, beat, phase, playing }
// beat and phase are sampled at one Link clock instant, "now".
napi_value State(napi_env env, napi_callback_info info)
{
  napi_value argv[1];
  double quantum = 4.0;
  if (!readArgs(env, info, 1, argv) || !readDouble(env, argv[0], &quantum))
  {
    return nullptr;
  }
  if (!(quantum >= 1.0 && quantum <= 64.0))
  {
    quantum = 4.0;
  }

  bool enabled;
  double peers, tempo, beat, phase;
  bool playing;
  {
    std::lock_guard<std::mutex> lock(gMutex);
    auto& l = link();
    const auto now = l.clock().micros();
    const auto state = l.captureAppSessionState();
    enabled = l.isEnabled();
    peers = static_cast<double>(l.numPeers());
    tempo = state.tempo();
    beat = state.beatAtTime(now, quantum);
    phase = state.phaseAtTime(now, quantum);
    playing = state.isPlaying();
  }

  napi_value obj;
  NAPI_CALL(env, napi_create_object(env, &obj));
  if (!setBool(env, obj, "enabled", enabled) || !setNumber(env, obj, "peers", peers)
      || !setNumber(env, obj, "tempo", tempo) || !setNumber(env, obj, "beat", beat)
      || !setNumber(env, obj, "phase", phase) || !setBool(env, obj, "playing", playing))
  {
    return nullptr;
  }
  return obj;
}

void Cleanup(void*)
{
  std::lock_guard<std::mutex> lock(gMutex);
  if (gLink)
  {
    gLink->enable(false);
    delete gLink;
    gLink = nullptr;
  }
}

napi_value Init(napi_env env, napi_value exports)
{
  NAPI_CALL(env, napi_add_env_cleanup_hook(env, Cleanup, nullptr));
  const napi_property_descriptor props[] = {
    {"enable", nullptr, Enable, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"setTempo", nullptr, SetTempo, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"state", nullptr, State, nullptr, nullptr, nullptr, napi_default, nullptr},
  };
  NAPI_CALL(env,
    napi_define_properties(env, exports, sizeof(props) / sizeof(props[0]), props));
  return exports;
}

} // namespace

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
