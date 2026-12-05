import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedLayout, PublicLayout } from '@/components/Layouts'
import { DashboardPage, LessonDetailPage, LessonsPage, PracticePage, ProgressPage, SettingsPage } from '@/pages/LearningPages'
import { LandingPage, LoginPage, RegisterPage } from '@/pages/PublicPages'
import { WalkthroughPage } from '@/pages/WalkthroughPage'
import { VoiceGuide } from '@/components/VoiceGuide'
import './App.css'
import './pages.css'

export default function App() {
  return <><Routes>
    <Route element={<PublicLayout />}>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
    </Route>
    <Route element={<ProtectedLayout />}>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/walkthrough" element={<WalkthroughPage />} />
      <Route path="/lessons" element={<LessonsPage />} />
      <Route path="/lessons/:id" element={<LessonDetailPage />} />
      <Route path="/practice" element={<PracticePage />} />
      <Route path="/progress" element={<ProgressPage />} />
      <Route path="/settings" element={<SettingsPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes><VoiceGuide /></>
}
