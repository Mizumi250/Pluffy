/* @arkzen:meta
name: os-driver-macos
version: 0.1.0
description: A macOS DriverKit extension project (generated only, build it on a Mac)
auth: false
*/

/* @arkzen:os:project
name: hello-dext
kind: driver
host: macos
language: cpp
license: MIT
*/

/* @arkzen:os:driver:hello_dext
class: usb
bus: usb
entitlements: [com.apple.developer.driverkit.allow-any-userclient-access]
*/

/* @arkzen:os:source:cpp:iface
part: driver
path: HelloDriver.iig
*/
#include <DriverKit/IOService.iig>

class HelloDriver : public IOService
{
public:
    virtual kern_return_t Start(IOService * provider) override;
    virtual kern_return_t Stop(IOService * provider) override;
};
/* @arkzen:os:source:cpp:iface:end */

/* @arkzen:os:source:cpp:impl
part: driver
path: HelloDriver.cpp
*/
#include <os/log.h>
#include <DriverKit/IOUserServer.h>
#include <DriverKit/IOLib.h>
#include "HelloDriver.h"

kern_return_t IMPL(HelloDriver, Start)
{
    kern_return_t ret = Start(provider, SUPERDISPATCH);
    os_log(OS_LOG_DEFAULT, "hello dext started");
    return ret;
}

kern_return_t IMPL(HelloDriver, Stop)
{
    return Stop(provider, SUPERDISPATCH);
}
/* @arkzen:os:source:cpp:impl:end */
