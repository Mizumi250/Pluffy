/* @arkzen:meta
name: os-driver-windows
version: 0.1.0
description: A Windows kernel driver project (KMDF, generated only, build it on Windows)
auth: false
*/

/* @arkzen:os:project
name: hello-win
kind: driver
host: windows
language: c
license: MIT
*/

/* @arkzen:os:driver:hello_win
class: serial
bus: platform
inf: hello_win
signing: test signing in a virtual machine only
*/

/* @arkzen:os:source:c:driver
part: driver
path: driver.c
*/
#include <ntddk.h>
#include <wdf.h>

DRIVER_INITIALIZE DriverEntry;
EVT_WDF_DRIVER_DEVICE_ADD HelloEvtDeviceAdd;

NTSTATUS DriverEntry(PDRIVER_OBJECT DriverObject, PUNICODE_STRING RegistryPath)
{
    WDF_DRIVER_CONFIG config;
    WDF_DRIVER_CONFIG_INIT(&config, HelloEvtDeviceAdd);
    return WdfDriverCreate(DriverObject, RegistryPath, WDF_NO_OBJECT_ATTRIBUTES, &config, WDF_NO_HANDLE);
}

NTSTATUS HelloEvtDeviceAdd(WDFDRIVER Driver, PWDFDEVICE_INIT DeviceInit)
{
    WDFDEVICE device;
    UNREFERENCED_PARAMETER(Driver);
    return WdfDeviceCreate(&DeviceInit, WDF_NO_OBJECT_ATTRIBUTES, &device);
}
/* @arkzen:os:source:c:driver:end */
