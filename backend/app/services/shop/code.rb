module Shop
  module Code
    module_function

    def normalize(code) = code.to_s.gsub(/\s+/, "")

    def redeem(user, code)
      code = normalize(code)
      packs = Pack.order(:position).pluck(:name, :availability).filter_map { |name, rule| name if codes(rule).include?(code) }
      user.code_unlocks.create_or_find_by!(code:) if packs.any?
      packs
    end

    def codes(rule)
      (rule["regras"] || [ rule ]).filter_map { |each| normalize(each["codigo"]) if each["regra"] == "codigo" }
    end
  end
end
