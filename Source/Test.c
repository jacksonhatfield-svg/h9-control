#include "Recovery.h"
#include <assert.h>
#include <stdio.h>
int main(void) {
    Session s={0};
    assert(decide(&s,5,0,0,0,0)==Wait);
    begin(&s,Recovery,10,true);
    assert(decide(&s,10,0,0,0,0)==Request);
    assert(decide(&s,11,0,0,0,0)==Wait);
    assert(decide(&s,14,1,0,0,0)==Wait);
    assert(decide(&s,15,0,0,0,0)==Request);
    assert(decide(&s,16,0,1,0,0)==Wait);
    assert(decide(&s,17,0,1,1,0)==Route);
    assert(decide(&s,17.5,0,1,1,0)==Wait);
    assert(decide(&s,18,0,1,1,1)==Done);
    assert(decide(&s,20,0,0,0,0)==Wait);
    begin(&s,Once,0,false);
    assert(decide(&s,0,0,0,0,0)==Request);
    assert(decide(&s,9,0,0,0,0)==Wait);
    assert(decide(&s,10,0,1,1,0)==Done);
    begin(&s,Recovery,0,true);
    for (int i=0;i<30;i++) assert(decide(&s,i,0,0,0,0)==(i%3==0?Request:Wait));
    assert(s.attempts==10 && decide(&s,30,0,0,0,0)==Expired && s.mode==Idle);
    begin(&s,Recovery,0,true);
    assert(decide(&s,30,1,1,0,0)==MissingAudio);
    begin(&s,Once,0,true);
    for(int i=0;i<12;i++) decide(&s,i,0,1,1,0);
    assert(s.routes==3 && decide(&s,15,0,1,1,0)==Expired);
    assert(shouldRecover(1,1,0,0,Idle));
    assert(!shouldRecover(1,1,0,1,Idle));
    assert(!shouldRecover(0,1,0,0,Idle));
    assert(!shouldRecover(1,1,0,0,Once));
    assert(!shouldRecover(1,0,0,0,Idle));
    puts("Recovery tests passed");
}
