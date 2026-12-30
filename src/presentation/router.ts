import HomeView from '@/presentation/views/HomeView.vue'
import HabitCreateView from '@/presentation/views/HabitCreateView.vue'
import HabitEditView from '@/presentation/views/HabitEditView.vue'
import HabitSelectionEditView from '@/presentation/views/HabitSelectionEditView.vue'
import HabitDeleteView from '@/presentation/views/HabitDeleteView.vue'
import SettingsView from '@/presentation/views/SettingsView.vue'
import AnalyticsView from '@/presentation/views/AnalyticsView.vue'

import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/settings', name: 'settings', component: SettingsView },
  { path: '/analytics', name: 'analytics', component: AnalyticsView },
  //in create case, id wouldnt be created till habit is created,
  //warn user about unsaved changes?
  //https://router.vuejs.org/guide/advanced/navigation-guards.html - also useful for authent...
  //DEFINE CHILDREN
  {
    path: '/habit/create',
    name: 'habit_create',
    component: HabitCreateView
  },
  {
    path: '/habit/edit/:id',
    name: 'habit_edit',
    component: HabitEditView,
  },
  {
    path: '/habit/edit/',
    name: 'habit_selection_edit',
    component: HabitSelectionEditView,
  },
  {
    path: '/habit/delete/',
    name: 'habit_delete',
    component: HabitDeleteView
  }, 
]

export const router = createRouter({
  history: createWebHistory(), //html5 mode, shows full url
  routes, strict:true
})

//TODO: edit view has 2 zustände: liste mit allen habits und edit von einer habit.
//breakdown those 2 zustände
export function habit_edit_route(id: string) {
  router.push({name:"habit_edit", params: {id: id}})
}

export function habit_selection_edit_route() {
  router.push({name:"habit_selection_edit"})
}