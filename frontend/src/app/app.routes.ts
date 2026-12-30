import { Routes } from '@angular/router';
import { authGuard, staffGuard } from './core/auth.guard';
import { HomeComponent } from './pages/home/home.component';
import { BookingComponent } from './pages/booking/booking.component';
import { AuthComponent } from './pages/auth/auth.component';
import { MyAppointmentsComponent } from './pages/my-appointments/my-appointments.component';
import { AdminComponent } from './pages/admin/admin.component';
import { MembershipsComponent } from './pages/memberships/memberships.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'reservar', component: BookingComponent },
  { path: 'membresias', component: MembershipsComponent },
  { path: 'auth', component: AuthComponent },
  {
    path: 'mis-citas',
    component: MyAppointmentsComponent,
    canActivate: [authGuard],
  },
  {
    path: 'panel',
    component: AdminComponent,
    canActivate: [staffGuard],
  },
  { path: '**', redirectTo: '' },
];
