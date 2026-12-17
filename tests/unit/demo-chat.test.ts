import { POST } from "@/app/api/demo/chat/route";
import { generateResponse } from "@/lib/ai/provider";
import { rateLimitByIp } from "@/lib/ip-rate-limit";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/provider", () => ({
  generateResponse: vi.fn(async () => ({ text: "Sample answer" })),
}));
vi.mock("@/lib/ip-rate-limit", () => ({ rateLimitByIp: vi.fn(() => ({ allowed: true })) }));

function ask(schedule?: unknown) {
  return POST(
    new Request("http://localhost/api/demo/chat", {
      method: "POST",
      body: JSON.stringify({ message: "When can I take COMP 472?", schedule }),
    }),
  );
}

describe("demo adviser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses the validated schedule and reports conflicts to the model", async () => {
    const reply = await ask(["Winter 2027", "Fall 2026", "Winter 2027", "Winter 2027"]);
    expect(reply.status).toBe(200);
    const system = vi.mocked(generateResponse).mock.calls[0]?.[0].system;
    expect(system).toContain("COMP 352 (Winter 2027, planned)");
    expect(system).toContain("COMP 472 needs COMP 352 completed before Winter 2027.");
    expect(system).toContain("COMP 248 (Fall 2025, completed)");
  });

  it("keeps the original schedule for older clients", async () => {
    expect((await ask()).status).toBe(200);
    expect(vi.mocked(generateResponse).mock.calls[0]?.[0].system).toContain(
      "COMP 352 (Fall 2026, planned)",
    );
  });

  it("rejects unknown terms before using the model", async () => {
    expect((await ask(["Winter 2027", "Unknown", "Fall 2027", "Fall 2027"])).status).toBe(400);
    expect(generateResponse).not.toHaveBeenCalled();
  });

  it("keeps the same server limit across course changes", async () => {
    vi.mocked(rateLimitByIp).mockReturnValueOnce({
      allowed: false,
      remaining: 0,
      limit: 20,
      retryAfterMs: 30000,
    });
    expect((await ask(["Winter 2027", "Fall 2026", "Winter 2027", "Winter 2027"])).status).toBe(
      429,
    );
    expect(generateResponse).not.toHaveBeenCalled();
  });
});
