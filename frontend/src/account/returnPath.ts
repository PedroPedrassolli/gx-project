export function returnPath(state: unknown) {
  const from = typeof state === "object" && state !== null && "from" in state ? state.from : null;
  const internal =
    typeof from === "string" &&
    from.startsWith("/") &&
    !/^\/[/\\]/.test(from) &&
    from !== "/entrar";
  return internal ? from : "/";
}
