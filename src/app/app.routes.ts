import { Routes } from '@angular/router';
import { authGuard } from './core/security/auth.guard';
import { roleGuard } from './core/security/role.guard';

export const routes: Routes = [
  { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
  {
    path: 'auth',
    children: [
      {
        path: 'login',
        loadComponent: () => import('./feat/auth/login/login.component').then(m => m.LoginComponent)
      },
      // No hay registro público: las cuentas las crea un ADMIN desde /usuarios.
      { path: '', redirectTo: 'login', pathMatch: 'full' }
    ]
  },
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () => import('./feat/dashboard/dashboard.component').then(m => m.DashboardComponent)
  },
  {
    path: 'parking',
    canActivate: [authGuard],
    loadComponent: () => import('./feat/parking/parking.component').then(m => m.ParkingComponent)
  },
  {
    path: 'ingresos',
    canActivate: [authGuard],
    loadComponent: () => import('./feat/ingresos/ingresos.component').then(m => m.IngresosComponent)
  },
  {
    path: 'historial',
    canActivate: [authGuard],
    loadComponent: () => import('./feat/historial/historial.component').then(m => m.HistorialComponent)
  },
  {
    path: 'tarifas',
    canActivate: [authGuard],
    loadComponent: () => import('./feat/tarifas/tarifas.component').then(m => m.TarifasComponent)
  },
  {
    path: 'usuarios',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['ADMIN'] },
    loadComponent: () => import('./feat/usuarios/usuarios.component').then(m => m.UsuariosComponent)
  },
  {
    path: 'turno',
    canActivate: [authGuard],
    loadComponent: () => import('./feat/turno/turno.component').then(m => m.TurnoComponent)
  },
  {
    path: 'reportes',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['ADMIN'] },
    loadComponent: () => import('./feat/reportes/reportes.component').then(m => m.ReportesComponent)
  },
  { path: '**', redirectTo: '/dashboard' }
];
