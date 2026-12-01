type LeaveGuard = (proceed: () => void) => boolean;
let activeGuard: LeaveGuard | null = null;

export function registerArenaNavigation(guard: LeaveGuard) {
  activeGuard = guard;
  return () => { if (activeGuard === guard) activeGuard = null; };
}

export function interceptArenaNavigation(proceed: () => void): boolean {
  return activeGuard?.(proceed) ?? false;
}
