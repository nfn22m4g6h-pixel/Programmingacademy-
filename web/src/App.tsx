import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes, Link } from "react-router-dom";
import { I18nProvider, useI18n } from "./i18n";
import { AuthProvider } from "./lib/auth";
import { Container, Layout, Protected } from "./components/Layout";
import { PageLoader } from "./components/ui";
import Home from "./pages/Home";
import { Forgot, Login, Register } from "./pages/Auth";
import { CourseDetail, CoursesList, TestPage } from "./pages/Courses";
import { Checkout, Pricing, SandboxCheckout, SubscriptionPage } from "./pages/Billing";
import { Achievements, Certificates, Dashboard, Feedback, History, Notifications, Portfolio, ProfilePage, Projects, Verify } from "./pages/Student";


// Heavy, editor-based areas are code-split.
const PracticeList = lazy(() => import("./pages/Practice").then((m) => ({ default: m.PracticeList })));
const PracticeTask = lazy(() => import("./pages/Practice").then((m) => ({ default: m.PracticeTask })));
const Playground = lazy(() => import("./pages/Practice").then((m) => ({ default: m.Playground })));
const StudioList = lazy(() => import("./pages/Studio").then((m) => ({ default: m.StudioList })));
const StudioEditor = lazy(() => import("./pages/Studio").then((m) => ({ default: m.StudioEditor })));
const LessonPage = lazy(() => import("./pages/Lesson"));
const OlympiadList = lazy(() => import("./pages/Olympiads").then((m) => ({ default: m.OlympiadList })));
const OlympiadDetail = lazy(() => import("./pages/Olympiads").then((m) => ({ default: m.OlympiadDetail })));
const Legal = lazy(() => import("./pages/Legal"));
const Assistant = lazy(() => import("./pages/Assistant"));
const Teacher = lazy(() => import("./pages/Teacher"));
const Admin = lazy(() => import("./pages/admin/Admin"));

function NotFound() {
  const { t } = useI18n();
  return <Container className="text-center"><div className="font-serif text-8xl font-bold text-gold-500">404</div><p className="mt-3 muted">{t("404")}</p><Link to="/" className="btn-primary mt-6">{t("nav.home")}</Link></Container>;
}

const P = ({ children }: { children: React.ReactNode }) => <Protected>{children}</Protected>;

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="login" element={<Login />} />
                <Route path="register" element={<Register />} />
                <Route path="forgot" element={<Forgot />} />
                <Route path="courses" element={<CoursesList />} />
                <Route path="courses/:slug" element={<CourseDetail />} />
                <Route path="pricing" element={<Pricing />} />
                <Route path="olympiads" element={<OlympiadList />} />
                <Route path="olympiads/:slug" element={<OlympiadDetail />} />
                <Route path="verify" element={<Verify />} />
                <Route path="verify/:code" element={<Verify />} />
                <Route path="u/:slug" element={<Portfolio />} />
                <Route path="legal/:doc" element={<Legal />} />

                <Route path="dashboard" element={<P><Dashboard /></P>} />
                <Route path="lessons/:id" element={<P><LessonPage /></P>} />
                <Route path="tests/:id" element={<P><TestPage /></P>} />
                <Route path="practice" element={<P><PracticeList /></P>} />
                <Route path="practice/:id" element={<P><PracticeTask /></P>} />
                <Route path="playground" element={<P><Playground /></P>} />
                <Route path="studio" element={<P><StudioList /></P>} />
                <Route path="studio/:id" element={<P><StudioEditor /></P>} />
                <Route path="assistant" element={<P><Assistant /></P>} />
                <Route path="profile" element={<P><ProfilePage /></P>} />
                <Route path="certificates" element={<P><Certificates /></P>} />
                <Route path="achievements" element={<P><Achievements /></P>} />
                <Route path="notifications" element={<P><Notifications /></P>} />
                <Route path="history" element={<P><History /></P>} />
                <Route path="projects" element={<P><Projects /></P>} />
                <Route path="feedback" element={<P><Feedback /></P>} />
                <Route path="subscription" element={<P><SubscriptionPage /></P>} />
                <Route path="checkout/sandbox/:id" element={<P><SandboxCheckout /></P>} />
                <Route path="checkout/:plan" element={<P><Checkout /></P>} />
                <Route path="teacher" element={<P><Teacher /></P>} />
                <Route path="admin" element={<Protected roles={["ADMIN"]}><Admin /></Protected>} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </I18nProvider>
  );
}
