#!/usr/bin/env bash
# PreToolUse hook for the reviewer subagent: let Bash run only commands that read.
cmd=$(jq -r '.tool_input.command // empty')
deny() { echo "Blocked for the reviewer, which only reads: $1" >&2; exit 2; }

# Writes to /dev/null are harmless; any other redirect or substitution could write.
check=${cmd//[0-9]>\/dev\/null/}
check=${check//>\/dev\/null/}
check=${check//2>&1/}
[[ $check == *'>'* || $check == *'`'* || $check == *'$('* || $check == *'<('* ]] && deny "redirects and substitutions"
[[ $check == *--output* ]] && deny "--output"

# Check each command of a pipeline or chain.
while IFS= read -r part; do
  read -ra words <<<"$part"
  [[ ${#words[@]} -eq 0 ]] && continue
  case ${words[0]} in
    cat | head | tail | ls | grep | rg | wc | sort | uniq | cut | tr | diff | tree | pwd | echo | jq | basename | dirname | file | stat | true) ;;
    sed) [[ $part =~ (^|[[:space:]])-[a-zA-Z]*i|--in-place ]] && deny "sed -i" ;;
    find) [[ $part =~ -(delete|exec|execdir|ok|okdir|fprint|fprint0|fprintf|fls) ]] && deny "find $BASH_REMATCH" ;;
    git)
      case ${words[1]} in
        diff | log | show | status | grep | blame | rev-parse | merge-base | ls-files | ls-tree | cat-file | shortlog | describe | rev-list) ;;
        branch) for w in "${words[@]:2}"; do
            [[ $w =~ ^(--show-current|-a|-r|--list|-v|-vv|--all|--remotes|--merged|--no-merged|--contains)$ ]] || deny "git branch $w"
          done ;;
        *) deny "git ${words[1]}" ;;
      esac ;;
    *) deny "${words[0]}" ;;
  esac
done < <(sed -E 's/(\|\||&&|[|;&])/\n/g' <<<"$cmd")
exit 0
