import SessionWatcher from "./session-watcher";

export default function AdminLayout({ children }) {
  return <>{children}<SessionWatcher /></>;
}
