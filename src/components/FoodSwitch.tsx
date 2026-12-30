import { NavLink } from 'react-router-dom'

/** Plan and recipes share one tab. */
export function FoodSwitch() {
  return (
    <nav className="switch" aria-label="Essen">
      <NavLink to="/essen">Wochenplan</NavLink>
      <NavLink to="/rezepte">Rezepte</NavLink>
    </nav>
  )
}
