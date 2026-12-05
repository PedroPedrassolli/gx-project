module CatalogFixture
  def load_catalog
    Catalog::Importer.new(Rails.root.join("test/fixtures/files/catalogo")).run
    Catalog::Snapshot.reset!
  end
end
