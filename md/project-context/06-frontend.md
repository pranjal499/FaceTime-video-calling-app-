# Frontend Reference

## Current composition

`main.tsx` renders `App` with React Strict Mode. `App.tsx` renders `Home`, which composes:

- `home/Navbar.tsx` — fixed dark navbar with brand, Login, and Sign Up buttons.
- `home/Hero.tsx` — product headline, descriptive copy, and Get Started button.
- `home/FeaturesGrid.tsx` — three marketing feature cards.
- `Footer.tsx` — brand and copyright text.

## Styling

- Tailwind CSS is imported from `src/style.css` through the Vite Tailwind plugin.
- Syne is loaded from Google Fonts and used through `.primary-font`.
- `index.css` contains the original Vite-style theme but is currently commented out at the entrypoint.
- `App.css` contains a mostly commented-out original starter template and is not imported by the active entrypoint.

## Current behavior

The page is visual only. Buttons do not currently navigate, authenticate, create a meeting, or join a room. Supabase JS is present as a dependency but no client initialization or auth flow is present in the tracked source.

## UI maintenance notes

- Several class names appear misspelled or nonstandard, such as `transitions-colors`, `tex-bold`, and `semibold`; verify the rendered output before relying on them.
- Avoid promising security, video quality, or latency guarantees in user-visible copy until the underlying systems exist and are measured.
- The empty `src/landings/Navbar.tsx` and the active `src/landings/home/Navbar.tsx` should be consolidated or clearly differentiated before expanding navigation.
