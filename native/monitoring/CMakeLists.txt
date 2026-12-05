cmake_minimum_required(VERSION 3.20)

project(xeon_monitoring LANGUAGES CXX)

option(XEON_BUILD_TESTS "Build standalone monitoring test" OFF)

add_library(xeon_monitoring SHARED
    src/monitoring.cpp
)

target_include_directories(xeon_monitoring
    PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/include
)

target_compile_features(xeon_monitoring PRIVATE cxx_std_17)

target_compile_definitions(xeon_monitoring
    PRIVATE
        XEON_MONITORING_EXPORTS
        _WIN32_WINNT=0x0601
        WINVER=0x0601
        NTDDI_VERSION=0x06010000
)

target_link_libraries(xeon_monitoring
    PRIVATE
        Pdh
        Iphlpapi
)

set_target_properties(xeon_monitoring PROPERTIES
    OUTPUT_NAME "xeon_monitoring"
)

install(TARGETS xeon_monitoring
    RUNTIME DESTINATION bin
    LIBRARY DESTINATION lib
    ARCHIVE DESTINATION lib
)

if(XEON_BUILD_TESTS)
    add_executable(xeon_monitoring_test src/test_main.cpp)
    target_link_libraries(xeon_monitoring_test PRIVATE xeon_monitoring)
    target_compile_features(xeon_monitoring_test PRIVATE cxx_std_17)
endif()