begin;

-- Defining this function does not delete any existing board.
create or replace function public.delete_board(p_board uuid, p_confirmation text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_board public.boards;
begin
  if auth.uid() is null then
    raise exception 'Faça login para excluir um quadro.';
  end if;

  -- Same lock used by board_action/accept_invitation; no concurrent writes.
  select * into selected_board from public.boards where id = p_board for update;
  if not found or selected_board.owner_id is distinct from auth.uid() then
    raise exception 'Somente o proprietário pode excluir este quadro.';
  end if;
  if p_confirmation is distinct from selected_board.name then
    raise exception 'Digite exatamente o nome do quadro para confirmar.';
  end if;

  -- Delete children in FK order, inside this single transaction.
  delete from public.card_assignees where board_id = p_board;
  delete from public.card_labels where board_id = p_board;
  delete from public.card_dependencies where board_id = p_board;
  delete from public.comments where board_id = p_board;
  delete from public.activity_events where board_id = p_board;
  delete from public.board_invitations where board_id = p_board;
  delete from public.cards where board_id = p_board;
  delete from public.labels where board_id = p_board;
  delete from public.board_columns where board_id = p_board;
  delete from public.board_members where board_id = p_board;
  delete from public.boards where id = p_board;
end;
$$;

revoke all on function public.delete_board(uuid, text) from public, anon;
grant execute on function public.delete_board(uuid, text) to authenticated;

commit;
