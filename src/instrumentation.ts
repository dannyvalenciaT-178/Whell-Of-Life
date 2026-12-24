import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  const { message, digest } = error as Error & { digest?: string };
  console.error(
    JSON.stringify({
      event: "request_error",
      at: new Date().toISOString(),
      digest,
      message,
      method: request.method,
      route: context.routePath,
      type: context.routeType,
    }),
  );
};
