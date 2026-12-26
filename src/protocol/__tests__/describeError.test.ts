import { expect, test } from "bun:test";
import { describeError } from "../describeError";

test("names every cause, and nothing else the error carries", () => {
  const request = Object.assign(new Error("Refused"), { path: "http://127.0.0.1/?code=secret" });
  const description = describeError(new Error("No answer", { cause: request }));
  expect(description).toContain("No answer");
  expect(description).toContain("Caused by: Error: Refused");
  expect(description).toContain("describeError.test.ts");
  expect(description).not.toContain("secret");
});

test("describes a thrown value that is not an error, and an error without a stack", () => {
  expect(describeError("odd")).toBe("odd");
  expect(describeError(Object.assign(new Error("Bare"), { stack: undefined }))).toBe("Bare");
});

test("ends when an error causes itself", () => {
  const error = new Error("Loop");
  error.cause = error;
  expect(describeError(error).match(/Error: Loop/g)).toHaveLength(5);
});
