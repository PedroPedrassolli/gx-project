require "json"
require "net/http"

module GameData
  class Yugipedia
    class Error < StandardError; end
    API = URI("https://yugipedia.com/api.php")
    USER_AGENT = "gx-project-dados/1.0 (https://github.com/PedroPedrassolli/gx-project)".freeze
    BATCH = 50

    Page = Data.define(:id, :revision, :title, :text)

    def initialize(pause: 1)
      @pause = pause
    end

    def pages_by_id(ids)
      ids.each_slice(BATCH).each_with_object({}) do |slice, found|
        query(pageids: slice.join("|"))["pages"].each do |data|
          page = build(data)
          found[page.id] = page if page
        end
      end
    end

    def pages_by_title(titles, section: nil)
      by_title(titles) do |joined|
        result = query({ titles: joined, redirects: 1, rvsection: section }.compact)
        [ result, result["pages"].filter_map { |data| build(data) }.index_by(&:title) ]
      end
    end

    def images_by_title(titles)
      by_title(titles) do |joined|
        result = images(titles: joined, redirects: 1)
        [ result, result["pages"].to_h { |data| [ data["title"], data.dig("original", "source") ] } ]
      end
    end

    def images_by_revision(revisions)
      revisions.uniq.each_slice(BATCH).each_with_object({}) do |slice, found|
        images(revids: slice.join("|"), prop: "pageimages|revisions", rvprop: "ids")["pages"].each do |data|
          url = data.dig("original", "source")
          data["revisions"].each { |revision| found[revision["revid"]] = url } if url
        end
      end
    end

    def category_members(category_id)
      request(action: "query", list: "categorymembers", cmpageid: category_id, cmlimit: 500)
        .dig("query", "categorymembers").map { |member| member["title"] }
    end

    private

    def query(params)
      request(action: "query", prop: "revisions", rvprop: "ids|content", rvslots: "main", **params)
        .fetch("query")
    end

    def images(params)
      request(action: "query", prop: "pageimages", piprop: "original", **params).fetch("query")
    end

    def request(params)
      sleep(@pause)
      uri = API.dup
      uri.query = URI.encode_www_form(params.merge(format: "json", formatversion: 2))
      response = Net::HTTP.get_response(uri, "User-Agent" => USER_AGENT)
      raise Error, "a Yugipedia respondeu #{response.code}" unless response.is_a?(Net::HTTPSuccess)

      JSON.parse(response.body)
    end

    def build(data)
      revision = data["revisions"]&.first
      return unless revision

      Page.new(id: data["pageid"], revision: revision["revid"], title: data["title"],
               text: revision.dig("slots", "main", "content"))
    end

    def by_title(titles)
      titles.uniq.each_slice(BATCH).each_with_object({}) do |slice, found|
        wiki_titles = slice.map { |title| wiki_title(title) }
        result, values = yield(wiki_titles.join("|"))
        slice.zip(wiki_titles).each do |title, wiki|
          value = values[final_title(result, wiki)]
          found[title] = value if value
        end
      end
    end

    def wiki_title(title) = title.delete("#")

    def final_title(result, title)
      [ "normalized", "redirects" ].reduce(title) do |current, key|
        result.fetch(key, []).find { |change| change["from"] == current }&.fetch("to") || current
      end
    end
  end
end
