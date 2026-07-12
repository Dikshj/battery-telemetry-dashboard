import { isRouteErrorResponse, useNavigate, useRouteError } from "react-router-dom";
import { ErrorState } from "./components/ErrorState/ErrorState";

/** Wired as React Router's `errorElement`, which already catches render errors,
 *  loader errors and 404s — so there's no reason to hand-roll a class boundary. */
export function RouteError() {
  const error = useRouteError();
  const navigate = useNavigate();

  const description = isRouteErrorResponse(error)
    ? `${error.status} — that route doesn't exist.`
    : error instanceof Error
      ? error.message
      : "Something in this view failed to render.";

  return (
    <div className="shell">
      <ErrorState
        title="This view crashed"
        description={description}
        onRetry={() => navigate(0)}
        retryLabel="Reload"
      />
    </div>
  );
}
