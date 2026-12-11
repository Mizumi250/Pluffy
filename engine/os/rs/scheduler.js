// Scheduler for the x86_64 Rust kernel generator, from os:scheduler. Kernel tasks on one CPU.
//
// Supported: policy round_robin (preemptive: true or false) and cooperative, tick_hz, max_tasks, stack_size,
// idle_task. Not generated yet (refused): policy priority and mlfq, smp: true.
// Preemption is driven by the os:interrupts timer, so a preemptive scheduler needs one.
import { osNumber, KIB } from '../common/units.js'
import { fill } from './templates.js'

export function planScheduler(os) {
  const errors = [], notes = []
  if (!os.scheduler) return { enabled: false, errors, notes }
  const d = os.scheduler.data ?? {}
  const policy = d.policy ?? 'round_robin'
  if (policy === 'none') {
    notes.push('os:scheduler policy: none generates no scheduler.')
    return { enabled: false, errors, notes }
  }
  if (policy === 'priority' || policy === 'mlfq') errors.push(`os:scheduler policy: ${policy} is not generated yet. Supported now: round_robin, cooperative, none.`)
  if (d.smp === true) errors.push('os:scheduler smp: true is not generated yet. The scheduler runs on one CPU.')

  const preemptive = policy === 'cooperative' ? false : d.preemptive !== false
  const maxTasks = d.max_tasks ?? 16
  const stackSize = d.stack_size !== undefined ? osNumber(d.stack_size) : 16n * KIB
  const idle = d.idle_task !== false
  if (!Number.isInteger(maxTasks) || maxTasks < (idle ? 3 : 2) || maxTasks > 1024) errors.push(`os:scheduler max_tasks ${maxTasks} must be a whole number from ${idle ? 3 : 2} to 1024 (the boot task${idle ? ', the idle task' : ''} and at least one more).`)
  if (stackSize !== undefined && (stackSize < 4n * KIB || stackSize > 1024n * KIB)) errors.push('os:scheduler stack_size must be between 4K and 1M.')

  const timer = os.interrupts?.data?.timer
  const timerHz = timer?.hz
  let slice = 1
  if (preemptive) {
    if (!timerHz) errors.push('a preemptive scheduler needs an os:interrupts timer (timer: { source: pit, hz: ... }), which drives the time slices. Use policy: cooperative or preemptive: false, or add a timer.')
    else if (d.tick_hz !== undefined) {
      if (timerHz % d.tick_hz !== 0 || d.tick_hz > timerHz) errors.push(`os:scheduler tick_hz ${d.tick_hz} must divide the os:interrupts timer hz ${timerHz} (the time slice is hz / tick_hz timer ticks).`)
      else slice = timerHz / d.tick_hz
    }
  } else if (d.tick_hz !== undefined) notes.push('os:scheduler tick_hz is ignored without preemption.')
  if (!os.interrupts && preemptive) { /* reported above */ }
  const features = Array.isArray(os.config?.data?.features) ? os.config.data.features : []
  if (!features.includes('scheduler') && features.length) notes.push('os:scheduler is declared but os:config features does not list scheduler.')
  return { enabled: errors.length === 0, errors, notes, policy, preemptive, maxTasks, stackSize: stackSize ?? 16n * KIB, idle, slice, hasTimer: !!timerHz, timerHz: timerHz ?? 0 }
}


// The pieces that depend on the processor. x86_64 is here; bare.js supplies the ones for aarch64 and riscv64.
export const X86_PARTS = {
  ASM: String.raw`global_asm!(r#"
.text
.global switch_context
switch_context:
    push rbp
    push rbx
    push r12
    push r13
    push r14
    push r15
    mov [rdi], rsp
    mov rsp, rsi
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    pop rbp
    ret

.global task_trampoline
task_trampoline:
    sti
    mov rdi, r12
    call task_main
    ud2
"#);

extern "C" {
    fn switch_context(save: *mut usize, next: usize);
    fn task_trampoline();
}
`,
  IRQ: String.raw`fn irq_save() -> u64 {
    let flags: u64;
    unsafe { asm!("pushfq", "pop {}", "cli", out(reg) flags) }
    flags
}

fn irq_restore(flags: u64) {
    if flags & (1 << 9) != 0 {
        unsafe { asm!("sti", options(nomem, nostack)) }
    }
}
`,
  IDLE_FN: String.raw`fn idle() {
    loop {
        unsafe { asm!("hlt", options(nomem, nostack)) }
    }
}
`,
  STACK_INIT: String.raw`    // Seven words are popped and returned through: r15 r14 r13 r12 rbx rbp, then the return address. After
    // the return the stack pointer is 16 byte aligned, as the trampoline's call expects.
    let sp = top - 16 - 7 * 8;
    let words = sp as *mut usize;
    for i in 0..6 {
        words.add(i).write(0);
    }
    words.add(3).write(entry as usize);
    words.add(6).write(task_trampoline as usize);
`,
  WAIT: '        asm!("sti", "hlt", "cli", options(nomem, nostack));\n',
  HALT_LOOP: '    loop {\n        unsafe { asm!("hlt") }\n    }\n',
}

export const SCHEDULER_RS = String.raw`//! Scheduler (generated from os:scheduler, policy @@POLICY@@, @@MODE@@).
//!
//! Tasks are kernel functions with their own stack. The boot context (kernel_main) is task 0, called "main".
//!   spawn(entry)       start a task (entry is a plain fn())
//!   yield_now()        let the next ready task run
//!   exit()             end the current task (also what happens when its function returns)
@@SLEEP_DOC@@//! @@IDLE_DOC@@

#![allow(dead_code)]

use core::arch::{asm, global_asm};
use core::ptr::addr_of_mut;

pub const MAX_TASKS: usize = @@MAX@@;
pub const STACK_SIZE: usize = @@STACK@@;
pub const PREEMPTIVE: bool = @@PREEMPT@@;
/// Timer ticks per time slice (preemptive only).
pub const SLICE_TICKS: u64 = @@SLICE@@;
const HAS_IDLE: bool = @@IDLE@@;

pub type TaskId = usize;

#[derive(Clone, Copy, PartialEq, Eq)]
enum State {
    Free,
    Ready,
    Running,
    Sleeping,
    Dead,
}

#[derive(Clone, Copy)]
struct Task {
    state: State,
    rsp: usize,
    name: &'static str,
    wake: u64,
}

#[derive(Clone, Copy)]
#[repr(align(16))]
struct Stack([u8; STACK_SIZE]);

const FREE: Task = Task { state: State::Free, rsp: 0, name: "", wake: 0 };
static mut TASKS: [Task; MAX_TASKS] = [FREE; MAX_TASKS];
static mut STACKS: [Stack; MAX_TASKS] = [Stack([0; STACK_SIZE]); MAX_TASKS];
static mut CURRENT: usize = 0;
static mut IDLE: usize = usize::MAX;
static mut SWITCHES: u64 = 0;
static mut SLICE_LEFT: u64 = SLICE_TICKS;

@@ASM@@
fn tasks() -> *mut Task {
    unsafe { addr_of_mut!(TASKS).cast::<Task>() }
}

@@IRQ@@
/// Where a new task begins: the trampoline calls task_main with the entry function, then exits.
#[no_mangle]
extern "C" fn task_main(entry: usize) -> ! {
    let function: fn() = unsafe { core::mem::transmute(entry) };
    function();
    exit()
}

@@IDLE_FN@@
/// Makes the boot context task 0 ("main") and creates the idle task. Run once, before spawn.
pub fn init() {
    unsafe {
        (*tasks()).state = State::Running;
        (*tasks()).name = "main";
        addr_of_mut!(CURRENT).write(0);
        if HAS_IDLE {
            let id = create("idle", idle).expect("the idle task needs a slot");
            addr_of_mut!(IDLE).write(id);
        }
    }
}

/// Prepares a stack so the first switch_context to this task starts task_trampoline with the entry in r12.
unsafe fn create(name: &'static str, entry: fn()) -> Result<TaskId, &'static str> {
    let mut slot = None;
    for id in 1..MAX_TASKS {
        let state = (*tasks().add(id)).state;
        if state == State::Free || state == State::Dead {
            slot = Some(id);
            break;
        }
    }
    let id = slot.ok_or("no free task slot")?;
    let top = addr_of_mut!(STACKS).cast::<Stack>().add(id) as usize + STACK_SIZE;
@@STACK_INIT@@    *tasks().add(id) = Task { state: State::Ready, rsp: sp, name, wake: 0 };
    Ok(id)
}

/// Starts a new task. Fails when all MAX_TASKS slots are in use.
pub fn spawn(name: &'static str, entry: fn()) -> Result<TaskId, &'static str> {
    let flags = irq_save();
    let result = unsafe { create(name, entry) };
    irq_restore(flags);
    result
}

unsafe fn pick(current: usize) -> Option<usize> {
    for step in 1..=MAX_TASKS {
        let id = (current + step) % MAX_TASKS;
        if id != addr_of_mut!(IDLE).read() && (*tasks().add(id)).state == State::Ready {
            return Some(id);
        }
    }
    None
}

unsafe fn wake_sleepers() {
@@WAKE@@}

/// Switches to the next ready task (or stays on the current one). Interrupts must be off.
unsafe fn switch_to_next() {
    let current = addr_of_mut!(CURRENT).read();
    if (*tasks().add(current)).state == State::Running {
        (*tasks().add(current)).state = State::Ready;
    }
    let next = loop {
        if let Some(id) = pick(current) {
            break id;
        }
        let idle_id = addr_of_mut!(IDLE).read();
        if idle_id != usize::MAX && current != idle_id {
            break idle_id;
        }
        if current == idle_id {
            // Nothing else is ready and this is the idle task: keep idling.
            break current;
        }
        // No idle task and nothing ready: wait here for an interrupt to wake somebody.
@@WAIT@@        wake_sleepers();
    };
    (*tasks().add(next)).state = State::Running;
    if next == current {
        return;
    }
    addr_of_mut!(CURRENT).write(next);
    *addr_of_mut!(SWITCHES) += 1;
    addr_of_mut!(SLICE_LEFT).write(SLICE_TICKS);
    switch_context(&mut (*tasks().add(current)).rsp, (*tasks().add(next)).rsp);
}

/// Lets the next ready task run. Returns when this task is scheduled again.
pub fn yield_now() {
    let flags = irq_save();
    unsafe { switch_to_next() };
    irq_restore(flags);
}

/// Ends the current task. Its slot can be used by a later spawn.
pub fn exit() -> ! {
    irq_save();
    unsafe {
        let current = addr_of_mut!(CURRENT).read();
        (*tasks().add(current)).state = State::Dead;
        switch_to_next();
    }
@@HALT_LOOP@@}
@@SLEEP@@
/// Called from the timer interrupt, after the interrupt was acknowledged.
pub fn tick() {
    unsafe {
        wake_sleepers();
@@PREEMPT_STEP@@    }
}

pub fn current_id() -> TaskId {
    unsafe { addr_of_mut!(CURRENT).read() }
}

pub fn current_name() -> &'static str {
    unsafe { (*tasks().add(current_id())).name }
}

/// Tasks that exist right now (ready, running or sleeping), not counting the idle task.
pub fn task_count() -> usize {
    let mut count = 0;
    unsafe {
        for id in 0..MAX_TASKS {
            let state = (*tasks().add(id)).state;
            if id != addr_of_mut!(IDLE).read() && state != State::Free && state != State::Dead {
                count += 1;
            }
        }
    }
    count
}

/// How many task switches have happened.
pub fn switches() -> u64 {
    unsafe { addr_of_mut!(SWITCHES).read() }
}
`

export function schedulerFile(s, arch = X86_PARTS) {
  const sleep = s.hasTimer ? String.raw`
/// Puts the current task to sleep for n timer ticks. Interrupts must be enabled or it never wakes.
pub fn sleep_ticks(n: u64) {
    let flags = irq_save();
    unsafe {
        let current = addr_of_mut!(CURRENT).read();
        (*tasks().add(current)).state = State::Sleeping;
        (*tasks().add(current)).wake = crate::time::ticks() + n;
        switch_to_next();
    }
    irq_restore(flags);
}
` : ''
  const wake = s.hasTimer
    ? `    let now = crate::time::ticks();\n    for id in 0..MAX_TASKS {\n        let task = tasks().add(id);\n        if (*task).state == State::Sleeping && (*task).wake <= now {\n            (*task).state = State::Ready;\n        }\n    }\n`
    : ''
  const preempt = s.preemptive
    ? `        let left = addr_of_mut!(SLICE_LEFT);\n        if left.read() > 1 {\n            left.write(left.read() - 1);\n        } else {\n            switch_to_next();\n        }\n`
    : ''
  return fill(SCHEDULER_RS, {
    POLICY: s.policy, MODE: s.preemptive ? `preemptive, ${s.slice} timer tick${s.slice === 1 ? '' : 's'} per time slice` : 'cooperative',
    MAX: s.maxTasks, STACK: Number(s.stackSize), PREEMPT: s.preemptive, SLICE: s.slice, IDLE: s.idle,
    SLEEP_DOC: s.hasTimer ? '//!   sleep_ticks(n)    sleep for n timer ticks\n' : '',
    IDLE_DOC: s.idle ? 'An idle task runs when nothing else can.' : 'With no idle task, the CPU waits inside the scheduler when nothing is ready.',
    SLEEP: sleep, WAKE: wake, PREEMPT_STEP: preempt,
    ASM: arch.ASM, IRQ: arch.IRQ, IDLE_FN: arch.IDLE_FN, STACK_INIT: arch.STACK_INIT, WAIT: arch.WAIT, HALT_LOOP: arch.HALT_LOOP,
  })
}
