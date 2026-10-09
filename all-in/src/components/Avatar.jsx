// Shows the user's profile picture if they have one, otherwise their
// initials on a colored circle. `size` is in pixels.
export default function Avatar({ user, size = 52 }) {
  const initials = user.username.slice(0, 2).toUpperCase()
  const style = { width: size, height: size, fontSize: size * 0.38 }

  if (user.avatarUrl) {
    return <img className="avatar" src={user.avatarUrl} alt={`${user.username}'s avatar`} style={style} />
  }
  return (
    <span className="avatar avatar--initials" role="img" aria-label={`${user.username}'s avatar`} style={style}>
      {initials}
    </span>
  )
}
