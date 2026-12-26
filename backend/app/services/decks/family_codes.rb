module Decks
  module FamilyCodes
    FILE = "archetype_setcode_constants.lua"
    LINE = /^SET_(\w+)\s*=\s*0x(\h+)/
    BRANCH = 0xf000
    ALSO = { "HOLE" => [ "TRAP_HOLE" ] }.freeze

    module_function

    def all = @all ||= Duel::Engine.scripts.read(FILE).scan(LINE).to_h { |name, code| [ name, code.hex ] }

    def of(name) = (@of ||= {})[name] ||= find(name)

    def find(name)
      key = name.upcase.scan(/[A-Z0-9]+/).join("_")
      all.values_at(key, *ALSO[key]).compact
    end

    def include?(families, codes) = families.product(codes).any? { |family, code| same?(family, code) }
    def same?(family, code) = code & Traits::FAMILY == family & Traits::FAMILY && code & family & BRANCH == family & BRANCH
  end
end
