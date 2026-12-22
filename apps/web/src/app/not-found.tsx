import Link from "next/link";
import styles from "./not-found.module.css";

// Next's built-in 404 carries a <style> tag without a nonce, which the CSP blocks.
export default function NotFound() {
  return (
    <main className={styles["page"]}>
      <h1>Page not found</h1>
      <p>The page you asked for does not exist.</p>
      <Link className={styles["link"]} href="/">
        Go to the home page
      </Link>
    </main>
  );
}
