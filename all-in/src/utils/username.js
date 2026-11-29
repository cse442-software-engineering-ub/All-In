// Helpers for showing usernames (card 235). Usernames can be up to 100
// characters with any characters in them, emoji included.

// The letter on a player's round badge: the first character, upper-cased.
// Array.from splits by whole characters, so an emoji name shows its emoji
// instead of half of one (name.charAt(0) gives a broken "�").
export function usernameInitial(name) {
  const first = Array.from(String(name ?? '').trim())[0]
  return first ? first.toUpperCase() : '?'
}
