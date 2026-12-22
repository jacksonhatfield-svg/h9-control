// All times are seconds. No Bluetooth operation runs from this file.
#pragma once
#include <stdbool.h>
typedef enum { Idle, Once, Recovery } Mode;
typedef enum { Wait, Request, Route, Done, Expired, MissingAudio } Step;
typedef struct {
    Mode mode;
    double deadline, next;
    unsigned attempts, routes;
    bool autoRoute;
} Session;

static inline void begin(Session *s, Mode mode, double now, bool route) {
    *s=(Session){.mode=mode, .deadline=now+(mode==Recovery?30:15),
        .next=now, .autoRoute=route};
}
static inline Step decide(Session *s, double now, bool busy, bool connected,
                           bool available, bool selected) {
    if (s->mode==Idle) return Wait;
    if (connected && available && (!s->autoRoute || selected)) {
        s->mode=Idle; return Done;
    }
    if (now>=s->deadline) {
        s->mode=Idle; return connected && !available ? MissingAudio : Expired;
    }
    if (busy) return Wait;
    if (connected) {
        if (!available) return Wait;
        if (s->routes<3 && (s->routes==0 || now>=s->next)) {
            s->routes++; s->next=now+2; return Route;
        }
        return Wait;
    }
    if (now<s->next || (s->mode==Once && s->attempts)) return Wait;
    s->attempts++; s->next=now+3; return Request;
}
static inline bool shouldRecover(bool armed, bool wasUp, bool up, bool releasing, Mode mode) {
    return armed && wasUp && !up && !releasing && mode==Idle;
}
