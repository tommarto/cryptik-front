import {
  createBrowserRouter,
  createRoutesFromElements,
  Navigate,
  Route,
} from 'react-router-dom'
import { AppRoutes } from './config/routes'
import { AppLayout } from './components/layout/AppLayout'
import { AuthLayout } from './components/layout/AuthLayout'
import { RequireAuth } from './components/layout/RequireAuth'
import { FacesScreen } from './screens/faces/FacesScreen'
import { GalleryScreen } from './screens/gallery/GalleryScreen'
import { ImageScreen } from './screens/image/ImageScreen'
import { InfiniteTalkScreen } from './screens/lipsync/InfiniteTalkScreen'
import { LoginScreen } from './screens/auth/LoginScreen'
import { NotFoundScreen } from './screens/NotFoundScreen'
import { VideoScreen } from './screens/video/VideoScreen'

export const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route element={<AuthLayout />}>
        <Route path={AppRoutes.Login} element={<LoginScreen />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path={AppRoutes.Home} element={<AppLayout />}>
          <Route index element={<Navigate to={AppRoutes.Gallery} replace />} />
          <Route path="lipsync/infinitetalk" element={<InfiniteTalkScreen />} />
          <Route path="video/generate" element={<VideoScreen />} />
          <Route path="video/seedance" element={<Navigate to={AppRoutes.Video} replace />} />
          <Route path="image/generate" element={<ImageScreen />} />
          <Route path="gallery" element={<GalleryScreen />} />
          <Route path="faces" element={<FacesScreen />} />
          <Route path="*" element={<NotFoundScreen />} />
        </Route>
      </Route>
    </>,
  ),
)
