require "test_helper"

class Duel::CardDatabaseTest < ActiveSupport::TestCase
  subject { Duel::Engine.cards }

  describe "#strings" do
    it "traz os textos dos efeitos, na ordem; carta desconhecida não tem nenhum" do
      strings = subject.strings(74191942)

      assert_equal [ "Select 5 cards from your Deck", "Select 1 card to add to your opponent's hand" ], strings.first(2)
      assert_equal 16, strings.size
      assert_equal [], subject.strings(1)
    end
  end

  describe "#texts" do
    it "traz o nome e o texto da carta, e nil para código que não existe" do
      name, text = subject.texts(73915052)

      assert_equal "Sheep Token", name
      assert_match(/Scapegoat/, text)
      assert_nil subject.texts(1)
    end
  end

  describe "#other_arts" do
    it "leva a arte alternativa ao código da carta original, e deixa de fora outra carta que só usa o nome dela" do
      dark_magician, red_dark_magician, umi, magellanica = 46986414, 36996508, 22702055, 26534688

      assert_equal({ 46986415 => dark_magician, red_dark_magician => dark_magician }, subject.other_arts.slice(46986415, red_dark_magician, dark_magician))
      assert_equal umi, subject.find(magellanica).alias_code
      assert_not subject.other_arts.key?(magellanica)
    end
  end

  describe "#find" do
    it "traz os dados de um monstro Normal" do
      card = subject.find(46986414)
      assert_equal [ 17, 2500, 2100, 7 ], [ card.type, card.attack, card.defense, card.level ]
    end

    it "separa os setcodes empacotados" do
      assert_equal [ 4258 ], subject.find(46986414).setcodes
    end

    it "separa nível e escalas de pêndulo" do
      card = subject.find(16178681)
      assert_equal [ 7, 4, 4, [ 153, 4338 ] ], [ card.level, card.lscale, card.rscale, card.setcodes ]
    end

    it "lê as setas do Link da DEF" do
      card = subject.find(1861629)
      assert_equal [ 0, 133 ], [ card.defense, card.link_marker ]
    end

    it "devolve nil para código que não existe" do
      assert_nil subject.find(1)
    end

    it "guarda a carta depois da primeira busca" do
      assert_same subject.find(46986414), subject.find(46986414)
    end
  end

  describe "#fill" do
    let(:data) { Duel::Native::CardData.new }

    it "preenche a estrutura da engine" do
      subject.fill(46986414, data)
      assert_equal [ 46986414, 2500, 32 ], [ data[:code], data[:attack], data[:attribute] ]
    end

    it "termina a lista de setcodes com zero" do
      subject.fill(46986414, data)
      assert_equal [ 4258, 0 ], data[:setcodes].read_array_of_uint16(2)
    end

    it "deixa só o código quando a carta não existe" do
      subject.fill(1, data)
      assert_equal [ 1, 0, 0 ], [ data[:code], data[:type], data[:setcodes].read_uint16 ]
    end
  end
end
