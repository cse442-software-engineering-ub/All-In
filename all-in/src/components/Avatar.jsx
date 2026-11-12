// Shows the user's profile picture if they have one, otherwise their
// initials on a colored circle. `size` is in pixels.
// `id` is optional (e.g. home_avatar).
export default function Avatar({ user, size = 52, id }) {
  const initials = user.username.slice(0, 2).toUpperCase()
  const style = { width: size, height: size, fontSize: size * 0.38 }
  const label = user.username ? `${user.username}'s avatar` : 'Your avatar'

  if (user.avatarUrl) {
    return <img id={id} className="avatar" src={user.avatarUrl} alt={label} style={style} />
  }
  return (
    <span id={id} className="avatar avatar--initials" role="img" aria-label={label} style={style}>
      {initials}
    </span>
  )
}
