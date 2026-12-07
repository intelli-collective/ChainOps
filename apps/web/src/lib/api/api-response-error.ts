/** Keeps Problem Details and response headers available without throwing plain JSON. */
export class ApiResponseError extends Error {
  readonly problem: unknown;
  readonly response: Response;

  constructor(problem: unknown, response: Response) {
    super(`API request failed (${response.status})`, { cause: problem });
    this.problem = problem;
    this.response = response;
    this.name = "ApiResponseError";
  }
}
