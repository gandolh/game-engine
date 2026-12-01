import type { SidebarsConfig } from '@docusaurus/plugin-content-docs'

const sidebars: SidebarsConfig = {
  docs: [
    {
      type: 'category',
      label: 'Start here',
      collapsible: false,
      items: [
        { type: 'link', label: 'Overview', href: '/' },
        { type: 'doc', id: 'architecture', label: 'The engine' },
        { type: 'doc', id: 'patterns', label: 'Patterns & techniques' },
      ],
    },
    {
      type: 'category',
      label: 'The games',
      collapsible: false,
      items: [
        { type: 'doc', id: 'games/farm', label: 'Farm Valley' },
        { type: 'doc', id: 'games/citadel', label: 'Citadel' },
        { type: 'doc', id: 'games/hollow', label: 'Hollow' },
        { type: 'doc', id: 'games/mathquest', label: 'MateQuest' },
      ],
    },
    {
      type: 'category',
      label: 'Design corpus',
      collapsed: true,
      items: [
        { type: 'doc', id: 'wiki/architecture', label: 'Architecture' },
        { type: 'doc', id: 'wiki/decisions', label: 'Decisions' },
        { type: 'doc', id: 'wiki/glossary', label: 'Glossary' },
        { type: 'doc', id: 'wiki/system-ordering', label: 'System ordering' },
        { type: 'doc', id: 'wiki/world-generation', label: 'World generation' },
        { type: 'doc', id: 'wiki/economy', label: 'Economy' },
        { type: 'doc', id: 'wiki/performance', label: 'Performance' },
        { type: 'doc', id: 'wiki/engine-ui', label: 'Engine UI' },
        { type: 'doc', id: 'wiki/asset-pipeline', label: 'Asset pipeline' },
        { type: 'doc', id: 'wiki/animation', label: 'Animation' },
        { type: 'doc', id: 'wiki/player-and-interaction', label: 'Player & interaction' },
        { type: 'doc', id: 'wiki/open-questions', label: 'Open questions' },
      ],
    },
    {
      type: 'category',
      label: 'Per-game corpus',
      collapsed: true,
      items: [
        { type: 'doc', id: 'wiki/overview', label: 'Farm overview' },
        { type: 'doc', id: 'wiki/citadel-overview', label: 'Citadel overview' },
        { type: 'doc', id: 'wiki/citadel-decisions', label: 'Citadel decisions' },
        { type: 'doc', id: 'wiki/citadel-rendering', label: 'Citadel rendering' },
        { type: 'doc', id: 'wiki/hollow-overview', label: 'Hollow overview' },
        { type: 'doc', id: 'wiki/mathquest-overview', label: 'MateQuest overview' },
      ],
    },
    {
      type: 'category',
      label: 'Status',
      collapsible: false,
      items: [{ type: 'doc', id: 'wiki/status', label: 'Where things stand' }],
    },
  ],
}

export default sidebars
