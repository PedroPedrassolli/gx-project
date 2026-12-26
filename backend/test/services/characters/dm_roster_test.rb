require "test_helper"

describe "rivais da era DM" do
  def self.seeds = Rails.root.join("db/seeds/jogo")

  def self.pool
    @pool ||= begin
      exceptions = GameData::Pool.exceptions(seeds)
      cards = YAML.safe_load_file(seeds.join("cartas.yml")).select { |card| GameData::Pool.engine_code(card, exceptions) }
      cards.index_by { |card| card["nome"] }
    end
  end

  let(:pool) { self.class.pool }
  let(:groups) { %w[amigos reino castelo cidade finalistas] }
  let(:rivals) { Characters::Roster.trail("dm").select { |character| groups.include?(character.group.id) } }

  def copies(deck) = deck.main.merge(deck.extra)
  def materials(fusion) = pool.fetch(fusion)["texto"].scan(/"([^"]+)"/).flatten.map { |name| name.delete("#") }

  it "abrem a trilha do DM na ordem da história, dos amigos do Yugi aos finalistas da Batalha da Cidade" do
    _(rivals.map(&:id)).must_equal %w[tea mokuba serenity rebecca weevil rex mako mai panik keith paradox pegasus
                                      espa rare_hunter strings arkana ishizu odion bakura marik]
    _(rivals.map(&:position)).must_equal (1..20).to_a
    _(rivals.chunk_while { |one, other| one.group == other.group }.map { |group| [ group.first.group.id, group.size ] }).must_equal groups.product([ 4 ])
  end

  it "jogam no nível mais fácil até o Reino dos Duelistas, e só os finalistas ensaiam o turno" do
    _(rivals.map(&:skill)).must_equal [ 1 ] * 8 + [ 2 ] * 12
    _(rivals.select(&:rehearses)).must_equal rivals.last(4)
  end

  it "pagam pela posição, com a mesma conta do GX" do
    _(rivals.map(&:victory_bonus)).must_equal (1..20).map { |position| position * (39 + position) }
    _(rivals.map(&:victory_bonus).minmax).must_equal [ 40, 1180 ]
  end

  it "têm o deck do jogo da série, com o nome, o nível e a página de onde saiu" do
    rivals.each do |character|
      _([ character.name, character.description, character.deck.name ]).must_equal [ character.name, character.description, character.deck.name ].map(&:presence)
      _(1..8).must_include character.deck.level
      _(character.deck.source).must_be_kind_of Integer
    end
    _(rivals.map { |character| character.deck.source }.uniq.size).must_equal 20
  end

  it "têm 40 cartas no Main, até 3 cópias, só cartas do jogo e as Fusões no Extra" do
    rivals.each do |character|
      deck = character.deck

      _(deck.card_names - pool.keys).must_be_empty "#{character.id}: fora do jogo"
      _([ character.id, deck.main.values.sum ]).must_equal [ character.id, 40 ]
      _(deck.extra.values.sum).must_be :<=, 15
      _(copies(deck).values.max).must_be :<=, 3
      _(deck.main.keys.select { |name| pool[name]["tipos"].to_a.include?("Fusion") }).must_be_empty "#{character.id}: Fusão no Main"
      _(deck.extra.keys.reject { |name| pool[name]["tipos"].to_a.include?("Fusion") }).must_be_empty "#{character.id}: Main no Extra"
      _(deck.card_names).must_include character.signature
    end
  end

  it "conseguem invocar as Fusões que levam: pelos materiais ou pelo Templo dos Reis" do
    rivals.select { |character| character.deck.extra.any? }.each do |character|
      next if character.deck.main.key?("Temple of the Kings")

      character.deck.extra.each_key { |fusion| _(materials(fusion) - character.deck.main.keys).must_be_empty "#{character.id}: #{fusion}" }
      _(character.deck.main.keys & [ "Polymerization", "Fusion Gate" ]).wont_be_empty
    end
  end

  it "trocam poucas cartas da lista original, e a que entrou está no deck" do
    rivals.each do |character|
      swaps = character.deck.swaps

      _(swaps.sum { |swap| swap["quantidade"] }).must_be :<=, 7, character.id
      swaps.each { |swap| _(character.deck.main.fetch(swap["entra"], 0)).must_be :>=, swap["quantidade"], "#{character.id}: #{swap['entra']}" }
    end
  end

  it "não travam o duelo: no máximo uma carta que impede os ataques enquanto fica na mesa" do
    rivals.each { |character| _(character.deck.main.values_at("Gravity Bind", "Level Limit - Area B").compact.sum).must_be :<=, 1, character.id }
  end
end
