import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'editor',
    pathMatch: 'full',
  },
  {
    path: 'editor',
    loadComponent: () =>
      import('./video-editor/components/pw-video-editor/pw-video-editor.component').then(
        (c) => c.PwVideoEditorComponent,
      ),
  },
];
