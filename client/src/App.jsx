import NavBar from "./Components/NavBar/NavBar";
import SiteMain from "./Components/SiteMain/SiteMain";
import Footer from "./Components/Footer/Footer";
import AuthProvider from "./Contexts/UserContext";
import { GoogleOAuthProvider } from "@react-oauth/google";

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

function App() {
  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <AuthProvider>
        <NavBar />
        <SiteMain />
        <Footer />
      </AuthProvider>
    </GoogleOAuthProvider>
  )
}

export default App
