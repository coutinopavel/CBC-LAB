import { Route, Routes } from 'react-router-dom'
import { moduleNavigationItems } from '../config/navigation.ts'
import { AppLayout } from '../layouts/AppLayout.tsx'
import { NotFoundPage } from '../pages/NotFoundPage.tsx'
import { DashboardPage } from '../../modules/dashboard/pages/DashboardPage.tsx'
import { FormatosPage } from '../../modules/formatos/ui/FormatosPage.tsx'
import { ModulePlaceholderPage } from '../../modules/module-placeholder/pages/ModulePlaceholderPage.tsx'

export function AppRouter() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        {moduleNavigationItems.map((item) => (
          <Route
            key={item.id}
            path={item.path}
            element={item.id === 'formatos' ? <FormatosPage titulo={item.label} /> : <ModulePlaceholderPage moduleItem={item} />}
          />
        ))}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
