import { Link, Outlet } from "react-router-dom";
import { DataProvider } from "./state/dataContext";

export function App() {
  return (
    <DataProvider>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" style={{ textDecoration: "none" }}>
            <span className="wordmark">
              Coulomb<span> AI</span>
            </span>
          </Link>
          <span className="hint">Battery Observability Platform</span>
        </div>
      </header>
      <main className="shell">
        <Outlet />
      </main>
    </DataProvider>
  );
}
