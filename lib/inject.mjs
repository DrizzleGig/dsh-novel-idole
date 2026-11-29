/**
 * Cordis service dependencies, shared by both halves.
 * `web` is optional in practice: the host reports web-unavailable instead of
 * failing to mount when the capability seam is absent.
 */
export const TOOL_INJECT = ["tools", "web"];
export const REMOTE_INJECT = ["agents", "workingDirectory", "typert", "web"];
