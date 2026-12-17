(function () {
  const ROUTES = {
    dashboard: { title: 'Dashboard', render: (el) => window.DashboardModule.render(el) },
    goals: { title: 'Goals', render: (el) => window.GoalsModule.render(el) },
    tasks: { title: 'Tasks', render: (el) => window.TasksModule.render(el) },
    projects: { title: 'Projects', render: (el) => window.ProjectsModule.render(el) },
    learning: { title: 'Learning & Skills', render: (el) => window.LearningModule.render(el) },
    finance: { title: 'Finance', render: (el) => window.FinanceModule.render(el) },
    notes: { title: 'Knowledge & Notes', render: (el) => window.NotesModule.render(el) },
    habits: { title: 'Habits & Journal', render: (el) => window.HabitsModule.render(el) },
    settings: { title: 'Settings', render: (el) => window.SettingsModule.render(el) }
  };

  let currentRoute = 'dashboard';

  async function navigate(route) {
    const target = ROUTES[route] ? route : 'dashboard';
    if (currentRoute === 'finance' && target !== 'finance' && window.FinanceModule) {
      window.FinanceModule.destroyCharts();
    }
    currentRoute = target;
    window.App.setHeader(ROUTES[target].title, []);
    await window.App.refreshSidebarBadges();

    const mainEl = document.getElementById('main-content');
    if (mainEl) {
      await ROUTES[target].render(mainEl);
    }
  }

  function getCurrentRoute() {
    return currentRoute;
  }

  window.Router = {
    navigate,
    getCurrentRoute
  };
})();
