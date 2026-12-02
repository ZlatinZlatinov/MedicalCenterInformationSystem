import NavBar from "./Components/NavBar/NavBar";
import SiteMain from "./Components/SiteMain/SiteMain";
import Footer from "./Components/Footer/Footer";
import AuthProvider from "./Contexts/UserContext";
import ToastProvider from "./Components/Common/ToastProvider";
import { GoogleOAuthProvider } from "@react-oauth/google";

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

function App() {
  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <ToastProvider>
        <AuthProvider>
          <a className="skip-link" href="#site-main">Skip to content</a>
          <NavBar />
          <SiteMain />
          <Footer />
        </AuthProvider>
      </ToastProvider>
    </GoogleOAuthProvider>
  )
}

export default App
