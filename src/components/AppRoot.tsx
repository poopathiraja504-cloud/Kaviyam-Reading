import App from "../App";
import { AuthProvider } from "../contexts/AuthContext";

export default function AppRoot() {
  return (
    <AuthProvider>
      <App />
    </AuthProvider>
  );
}
