import { auditInputSchema } from "@/src/validators/audit.validator";

describe("auditInputSchema Validator", () => {
  it("should accept valid HTTP URL", () => {
    const result = auditInputSchema.safeParse({ url: "http://example.com" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.url).toBe("http://example.com");
    }
  });

  it("should accept valid HTTPS URL", () => {
    const result = auditInputSchema.safeParse({ url: "https://digitalheroesco.com/about" });
    expect(result.success).toBe(true);
  });

  it("should reject invalid URL string", () => {
    const result = auditInputSchema.safeParse({ url: "not-a-valid-url" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe("Please provide a valid HTTP or HTTPS URL.");
    }
  });

  it("should reject FTP protocol URLs", () => {
    const result = auditInputSchema.safeParse({ url: "ftp://files.example.com" });
    expect(result.success).toBe(false);
  });

  it("should reject javascript pseudo-protocol URLs", () => {
    const result = auditInputSchema.safeParse({ url: "javascript:alert(1)" });
    expect(result.success).toBe(false);
  });

  it("should reject empty string", () => {
    const result = auditInputSchema.safeParse({ url: "" });
    expect(result.success).toBe(false);
  });

  it("should reject missing url field", () => {
    const result = auditInputSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});
