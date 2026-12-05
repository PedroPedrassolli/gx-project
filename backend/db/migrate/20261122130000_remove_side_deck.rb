class RemoveSideDeck < ActiveRecord::Migration[8.1]
  def up
    execute "DELETE FROM deck_cards WHERE section = 'side'"
  end

  def down = raise(ActiveRecord::IrreversibleMigration)
end
