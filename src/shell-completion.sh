_complete_bash() {
  local IFS=$'\n'
  local raw=($(clorb shell-completion --list "$COMP_LINE"))
  local trimmed=()
  trimmed+=( "${raw[@]}" )

  if (( ${#raw[@]} == 1 )); then
    trimmed+=( "${raw[0]%%:*}" )
  fi

  COMPREPLY=( "${trimmed[@]}" )
}

_generate_completions() {
  local idx=$1; shift
  local words=( "$@" )
  local current_word=${words[idx]}

  clorb _shell-completion --list "${words}"
}

_complete_zsh() {
  local -a raw trimmed
  local IFS=$'\n'
  raw=($(_generate_completions "$CURRENT" "${words[@]}"))

  for d in $raw; do trimmed+=( "${d%%:*}" ); done
  if (( ${#raw} == 1 )); then
    trimmed+=( "${raw[1]}" )
    raw+=( "${trimmed[1]}" )
  fi

  compadd -d raw -- $trimmed
}

if [ -n "${ZSH_VERSION:-}" ]; then
  autoload -Uz compinit
  compinit
  compdef _complete_zsh clorb
elif [ -n "${BASH_VERSION:-}" ]; then
  complete -F _complete_bash clorb
fi
