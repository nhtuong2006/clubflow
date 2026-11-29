import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { RequireRole } from './auth/RequireRole';
import { Layout } from './components/Layout';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import ApplicantHome from './pages/ApplicantHome';
import ApplicationFormPage from './pages/ApplicationFormPage';
import ExecutiveHome from './pages/ExecutiveHome';
import CampaignPage from './pages/CampaignPage';
import SetupPage from './pages/SetupPage';
import ApplicationsPage from './pages/ApplicationsPage';
import ApplicationDetailPage from './pages/ApplicationDetailPage';
import SchedulePage from './pages/SchedulePage';
import ResultsPage from './pages/ResultsPage';
import InterviewerHome from './pages/InterviewerHome';
import InterviewDetailPage from './pages/InterviewDetailPage';
import NotFoundPage from './pages/NotFoundPage';
import './styles.css';

const protectedRoute = (roles, Page) => <RequireRole roles={roles}><Page /></RequireRole>;

function App() {
  return <Layout><Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/applicant" element={protectedRoute(['applicant'], ApplicantHome)} />
    <Route path="/applicant/apply/:positionId" element={protectedRoute(['applicant'], ApplicationFormPage)} />
    <Route path="/executive" element={protectedRoute(['executive'], ExecutiveHome)} />
    <Route path="/executive/campaign" element={protectedRoute(['executive'], CampaignPage)} />
    <Route path="/executive/setup" element={protectedRoute(['executive'], SetupPage)} />
    <Route path="/executive/applications" element={protectedRoute(['executive'], ApplicationsPage)} />
    <Route path="/executive/applications/A01" element={protectedRoute(['executive'], ApplicationDetailPage)} />
    <Route path="/executive/schedule" element={protectedRoute(['executive'], SchedulePage)} />
    <Route path="/executive/results" element={protectedRoute(['executive'], ResultsPage)} />
    <Route path="/interviewer" element={protectedRoute(['interviewer'], InterviewerHome)} />
    <Route path="/interviewer/interviews/:interviewId" element={protectedRoute(['interviewer'], InterviewDetailPage)} />
    <Route path="*" element={<NotFoundPage />} />
  </Routes></Layout>;
}

document.title = 'ClubFlow';
createRoot(document.getElementById('root')).render(<BrowserRouter><AuthProvider><App /></AuthProvider></BrowserRouter>);
