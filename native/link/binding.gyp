{
  "targets": [
    {
      "target_name": "flipflip_link",
      "sources": ["src/flipflip_link.cc"],
      "include_dirs": [
        "vendor/link/include",
        "vendor/link/modules/asio-standalone/include"
      ],
      "defines": [
        "NAPI_VERSION=8",
        "ASIO_STANDALONE=1",
        "ASIO_NO_TYPEID=1",
        "ASIO_VERSION_NAMESPACE=link_asio_1_38_2"
      ],
      "cflags!": ["-fno-exceptions"],
      "cflags_cc!": ["-fno-exceptions", "-fno-rtti"],
      "conditions": [
        ["OS=='win'", {
          "defines": [
            "LINK_PLATFORM_WINDOWS=1",
            "INCL_EXTRA_HTON_FUNCTIONS=1",
            "_WIN32_WINNT=0x0601",
            "_SCL_SECURE_NO_WARNINGS",
            "NOMINMAX"
          ],
          "libraries": ["iphlpapi.lib", "ws2_32.lib", "winmm.lib"],
          "msvs_settings": {
            "VCCLCompilerTool": {
              "ExceptionHandling": 1,
              "AdditionalOptions": ["/bigobj"]
            }
          }
        }],
        ["OS=='mac'", {
          "defines": ["LINK_PLATFORM_UNIX=1", "LINK_PLATFORM_MACOSX=1"],
          "xcode_settings": {
            "GCC_ENABLE_CPP_EXCEPTIONS": "YES",
            "CLANG_CXX_LANGUAGE_STANDARD": "c++17",
            "CLANG_CXX_LIBRARY": "libc++",
            "MACOSX_DEPLOYMENT_TARGET": "10.15"
          }
        }],
        ["OS=='linux'", {
          "defines": ["LINK_PLATFORM_UNIX=1", "LINK_PLATFORM_LINUX=1"],
          "cflags_cc": ["-std=c++17", "-pthread"],
          "libraries": ["-latomic", "-lpthread"]
        }]
      ]
    }
  ]
}
