import { Link } from "react-router-dom";
import Page from "../components/Page";

export default function NotFound() {
  return (
    <Page title="Not found" back>
      <div className="px-6 py-16 text-center">
        <p className="text-6xl font-extrabold text-primary">404</p>
        <h2 className="mt-3 text-xl font-bold">This page doesn't exist</h2>
        <p className="mt-2 text-steel">
          The link may be broken, or the page may have been removed.
        </p>
        <Link to="/" className="btn-primary mt-6">
          Back to Home
        </Link>
      </div>
    </Page>
  );
}
