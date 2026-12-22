import { Fragment } from "react";
import { Link, useLocation } from "react-router-dom";
import useAuth from "../hooks/useAuth.js";
import { Loading } from "./StatusViews.jsx";

export default function RequireAuth({ children }) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status !== "ready") return <Loading />;
  if (user) return <Fragment key={user.id}>{children}</Fragment>;

  return (
    <div className="page">
      <div className="glass-card">
        <p className="eyebrow">06 / Workspace</p>
        <h1>Log in to use projects</h1>
        <p className="muted">Projects are private and saved to your account.</p>
        <p>
          <Link
            className="btn btn-primary"
            to="/login"
            state={{ from: location }}
          >
            Log in
          </Link>{" "}
          <Link
            className="btn btn-outline"
            to="/register"
            state={{ from: location }}
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
